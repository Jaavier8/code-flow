# Spring PetClinic · Buscar propietarios

> ¿Qué pasa cuando busco propietarios por apellido en PetClinic?

El formulario hace GET /owners?lastName=… Spring MVC crea un Owner vacío y le vuelca el parámetro antes de llamar al controlador, que busca por prefijo de apellido en páginas de 5. Según el resultado: página fuera de rango → redirige a la 1, ninguno → error en el formulario, uno → ficha del propietario, varios → listado paginado.

- **Formulario «Find Owners»** — [`src/main/resources/templates/owners/findOwners.html:9-31`](https://github.com/spring-projects/spring-petclinic/blob/1a87d2987d2cb7bd4247859db286b068cad1c40c/src/main/resources/templates/owners/findOwners.html#L9-L31)
  Plantilla Thymeleaf ligada al objeto owner; envía lastName por GET.
  - **Lista blanca de campos** — [`src/main/java/org/springframework/samples/petclinic/owner/OwnerController.java:59-62`](https://github.com/spring-projects/spring-petclinic/blob/1a87d2987d2cb7bd4247859db286b068cad1c40c/src/main/java/org/springframework/samples/petclinic/owner/OwnerController.java#L59-L62) · `setAllowedFields`
    Spring solo enlaza estos campos de la petición al Owner: evita que alguien fije el id u otros campos por parámetro (mass assignment).
  - **Crea el Owner del formulario** — [`src/main/java/org/springframework/samples/petclinic/owner/OwnerController.java:64-70`](https://github.com/spring-projects/spring-petclinic/blob/1a87d2987d2cb7bd4247859db286b068cad1c40c/src/main/java/org/springframework/samples/petclinic/owner/OwnerController.java#L64-L70) · `findOwner`
    @ModelAttribute se ejecuta antes de cada handler del controlador.
  - **GET /owners** — [`src/main/java/org/springframework/samples/petclinic/owner/OwnerController.java:94-130`](https://github.com/spring-projects/spring-petclinic/blob/1a87d2987d2cb7bd4247859db286b068cad1c40c/src/main/java/org/springframework/samples/petclinic/owner/OwnerController.java#L94-L130) · `processFindForm`
    Normaliza el apellido, busca y decide la respuesta según cuántos resultados haya.
    - **Pide la página al repositorio** — [`src/main/java/org/springframework/samples/petclinic/owner/OwnerController.java:141-146`](https://github.com/spring-projects/spring-petclinic/blob/1a87d2987d2cb7bd4247859db286b068cad1c40c/src/main/java/org/springframework/samples/petclinic/owner/OwnerController.java#L141-L146) · `findPaginatedForOwnersLastName`
      Páginas de 5; Spring Data cuenta desde 0, de ahí el page - 1.
      - **Consulta derivada del nombre** — [`src/main/java/org/springframework/samples/petclinic/owner/OwnerRepository.java:36-45`](https://github.com/spring-projects/spring-petclinic/blob/1a87d2987d2cb7bd4247859db286b068cad1c40c/src/main/java/org/springframework/samples/petclinic/owner/OwnerRepository.java#L36-L45) · `findByLastNameStartingWith`
    - _[página fuera de rango]_ **Redirige a la página 1** — [`src/main/java/org/springframework/samples/petclinic/owner/OwnerController.java:108-114`](https://github.com/spring-projects/spring-petclinic/blob/1a87d2987d2cb7bd4247859db286b068cad1c40c/src/main/java/org/springframework/samples/petclinic/owner/OwnerController.java#L108-L114) · `processFindForm`
      Conserva el apellido en la URL de redirección.
    - _[0 resultados]_ **Vuelve al formulario con «not found»** — [`src/main/java/org/springframework/samples/petclinic/owner/OwnerController.java:116-120`](https://github.com/spring-projects/spring-petclinic/blob/1a87d2987d2cb7bd4247859db286b068cad1c40c/src/main/java/org/springframework/samples/petclinic/owner/OwnerController.java#L116-L120) · `processFindForm`
      - ↪ Se pinta en el formulario
    - _[1 resultado]_ **Salta directo a la ficha** — [`src/main/java/org/springframework/samples/petclinic/owner/OwnerController.java:122-126`](https://github.com/spring-projects/spring-petclinic/blob/1a87d2987d2cb7bd4247859db286b068cad1c40c/src/main/java/org/springframework/samples/petclinic/owner/OwnerController.java#L122-L126) · `processFindForm`
      - **GET /owners/{ownerId}** — [`src/main/java/org/springframework/samples/petclinic/owner/OwnerController.java:178-186`](https://github.com/spring-projects/spring-petclinic/blob/1a87d2987d2cb7bd4247859db286b068cad1c40c/src/main/java/org/springframework/samples/petclinic/owner/OwnerController.java#L178-L186) · `showOwner`
        Vuelve a cargar el propietario por id y renderiza owners/ownerDetails.
    - _[varios resultados]_ **Listado paginado** — [`src/main/java/org/springframework/samples/petclinic/owner/OwnerController.java:128-139`](https://github.com/spring-projects/spring-petclinic/blob/1a87d2987d2cb7bd4247859db286b068cad1c40c/src/main/java/org/springframework/samples/petclinic/owner/OwnerController.java#L128-L139) · `addPaginationModel`
      - **Vista owners/ownersList** — [`src/main/resources/templates/owners/ownersList.html:9-30`](https://github.com/spring-projects/spring-petclinic/blob/1a87d2987d2cb7bd4247859db286b068cad1c40c/src/main/resources/templates/owners/ownersList.html#L9-L30)

<sub>Generado con code-flow · 12 pasos · 4 ficheros · 1a87d29</sub>
